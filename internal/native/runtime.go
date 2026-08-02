package native

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"sync"
	"time"
)

type Runtime struct {
	mu         sync.Mutex
	next       uint64
	components map[ComponentID]*ComponentScope
	traces     map[CauseID]*InteractionTrace
	active     []ComponentID
	exporter   RuntimeExporter
}

func NewRuntime(exporter RuntimeExporter) *Runtime {
	return &Runtime{
		next:       1,
		components: map[ComponentID]*ComponentScope{},
		traces:     map[CauseID]*InteractionTrace{},
		exporter:   exporter,
	}
}

func (r *Runtime) RegisterComponent(meta ComponentMeta) ComponentID {
	r.mu.Lock()
	defer r.mu.Unlock()

	id := ComponentID(r.nextID())
	r.components[id] = &ComponentScope{
		ID:            id,
		DefinitionID:  meta.DefinitionID,
		ParentID:      meta.ParentID,
		Name:          meta.Name,
		DOMNodes:      map[V8Handle]struct{}{},
		States:        map[StateID]StateCell{},
		Actions:       map[ActionID]ActionMeta{},
		Effects:       map[EffectID]EffectMeta{},
		Queries:       map[QueryID]QueryMeta{},
		Resources:     map[ResourceID]ResourceMeta{},
		Invalidations: []Invalidation{},
		CreatedAt:     time.Now(),
	}
	return id
}

func (r *Runtime) BindDOMNode(component ComponentID, handle V8Handle) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	scope, err := r.component(component)
	if err != nil {
		return err
	}
	scope.DOMNodes[handle] = struct{}{}
	r.recordLocked("dom.bound", component, 0, 0, 0)
	return nil
}

func (r *Runtime) BindState(component ComponentID, state StateID, name string, privacy string) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	scope, err := r.component(component)
	if err != nil {
		return err
	}
	scope.States[state] = StateCell{
		ID:        state,
		Name:      name,
		Privacy:   privacy,
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}
	r.recordLocked("state.bound", component, state, 0, 0)
	return nil
}

func (r *Runtime) RecordStateWrite(component ComponentID, state StateID, value Value, cause CauseID) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	scope, err := r.component(component)
	if err != nil {
		return err
	}
	cell := scope.States[state]
	cell.Value = value
	cell.UpdatedAt = time.Now()
	scope.States[state] = cell
	r.recordLocked("state.write", component, state, 0, cause)
	return nil
}

func (r *Runtime) BindAction(component ComponentID, action ActionID, name string) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	scope, err := r.component(component)
	if err != nil {
		return err
	}
	scope.Actions[action] = ActionMeta{
		ID:        action,
		Name:      name,
		Kind:      "client",
		CreatedAt: time.Now(),
	}
	r.recordLocked("action.bound", component, 0, action, 0)
	return nil
}

func (r *Runtime) EnterAction(component ComponentID, action ActionID, name string) (CauseID, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	if _, err := r.component(component); err != nil {
		return 0, err
	}
	cause := CauseID(r.nextID())
	r.traces[cause] = &InteractionTrace{
		ID:          cause,
		ComponentID: component,
		ActionID:    action,
		Name:        name,
		StartedAt:   time.Now(),
	}
	r.recordLocked("action.enter", component, 0, action, cause)
	return cause, nil
}

func (r *Runtime) BindEffect(component ComponentID, effect EffectID, name string) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	scope, err := r.component(component)
	if err != nil {
		return err
	}
	scope.Effects[effect] = EffectMeta{
		ID:        effect,
		Name:      name,
		CreatedAt: time.Now(),
	}
	return nil
}

func (r *Runtime) BindQuery(component ComponentID, query QueryID, name string) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	scope, err := r.component(component)
	if err != nil {
		return err
	}
	scope.Queries[query] = QueryMeta{
		ID:        query,
		Name:      name,
		CreatedAt: time.Now(),
	}
	return nil
}

func (r *Runtime) BindServerAction(action ActionID, name string) {
	r.mu.Lock()
	defer r.mu.Unlock()

	// Server actions are release-level metadata until bound to a concrete component trace.
	r.recordLocked("server-action.bound", 0, 0, action, 0)
}

func (r *Runtime) InvalidateComponent(component ComponentID, sourceID uint64, causeType string, cause CauseID) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	scope, err := r.component(component)
	if err != nil {
		return err
	}
	invalidation := Invalidation{
		ComponentID: component,
		SourceID:    sourceID,
		CauseType:   causeType,
		CauseID:     cause,
		CreatedAt:   time.Now(),
	}
	scope.Invalidations = append(scope.Invalidations, invalidation)
	r.recordLocked("component.invalidated", component, 0, 0, cause)
	return nil
}

func (r *Runtime) ExitAction(ctx context.Context, cause CauseID) error {
	r.mu.Lock()
	trace, ok := r.traces[cause]
	if !ok {
		r.mu.Unlock()
		return fmt.Errorf("unknown cause %d", cause)
	}
	now := time.Now()
	trace.EndedAt = &now
	exporter := r.exporter
	copyTrace := *trace
	r.mu.Unlock()

	if exporter != nil {
		return exporter.ExportTrace(ctx, copyTrace)
	}
	return nil
}

func (r *Runtime) CloseResource(component ComponentID, resource ResourceID) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	scope, err := r.component(component)
	if err != nil {
		return err
	}
	meta := scope.Resources[resource]
	now := time.Now()
	meta.ClosedAt = &now
	scope.Resources[resource] = meta
	return nil
}

func (r *Runtime) EnterRoute(path string) CauseID {
	r.mu.Lock()
	defer r.mu.Unlock()

	cause := CauseID(r.nextID())
	r.traces[cause] = &InteractionTrace{
		ID:        cause,
		Name:      "Navigation: " + path,
		StartedAt: time.Now(),
	}
	r.recordLocked("route.enter", 0, 0, 0, cause)
	return cause
}

func (r *Runtime) RegisterResource(component ComponentID, resource ResourceID, kind string, name string, cause CauseID) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	scope, err := r.component(component)
	if err != nil {
		return err
	}
	scope.Resources[resource] = ResourceMeta{
		ID:        resource,
		Kind:      kind,
		Name:      name,
		CreatedAt: time.Now(),
	}
	r.recordLocked("resource.register", component, 0, 0, cause)
	return nil
}

func (r *Runtime) CloseComponent(component ComponentID) (CleanupReport, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	scope, err := r.component(component)
	if err != nil {
		return CleanupReport{}, err
	}
	now := time.Now()
	scope.ClosedAt = &now

	remaining := make([]ResourceMeta, 0)
	for _, resource := range scope.Resources {
		if resource.ClosedAt == nil {
			remaining = append(remaining, resource)
		}
	}

	return CleanupReport{
		ComponentID:        component,
		ReleasedHandles:    len(scope.DOMNodes),
		RemainingResources: remaining,
		ClosedAt:           now,
	}, nil
}

func (r *Runtime) ComponentSnapshot(component ComponentID) (ComponentScope, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	scope, err := r.component(component)
	if err != nil {
		return ComponentScope{}, err
	}
	return cloneScope(*scope), nil
}

func (r *Runtime) MemoryReport(component ComponentID) (MemoryReport, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	scope, err := r.component(component)
	if err != nil {
		return MemoryReport{}, err
	}

	stateBytes := 0
	for _, state := range scope.States {
		stateBytes += state.Value.Bytes
		if stateBytes == 0 && state.Value.Text != "" {
			encoded, _ := json.Marshal(state.Value.Text)
			stateBytes += len(encoded)
		}
	}

	return MemoryReport{
		ComponentID:          component,
		DirectGoBytes:        estimateGoBytes(scope),
		ObservableStateBytes: stateBytes,
		RetainedHandleCount:  len(scope.DOMNodes),
		DOMNodeCount:         len(scope.DOMNodes),
		Confidence:           "medium",
		Note:                 "Go-owned allocations and mapper-owned handles are direct; V8 heap ownership requires host heap inspection.",
	}, nil
}

func (r *Runtime) component(id ComponentID) (*ComponentScope, error) {
	scope, ok := r.components[id]
	if !ok {
		return nil, fmt.Errorf("unknown component %d", id)
	}
	return scope, nil
}

func (r *Runtime) nextID() uint64 {
	id := r.next
	r.next++
	return id
}

func (r *Runtime) recordLocked(kind string, component ComponentID, state StateID, action ActionID, cause CauseID) {
	if cause == 0 {
		return
	}
	trace := r.traces[cause]
	if trace == nil {
		return
	}
	trace.Events = append(trace.Events, TraceEvent{
		Type:        kind,
		ComponentID: component,
		StateID:     state,
		ActionID:    action,
		CauseID:     cause,
		Timestamp:   time.Now(),
	})
}

func cloneScope(scope ComponentScope) ComponentScope {
	scope.DOMNodes = cloneSet(scope.DOMNodes)
	scope.States = cloneMap(scope.States)
	scope.Actions = cloneMap(scope.Actions)
	scope.Effects = cloneMap(scope.Effects)
	scope.Queries = cloneMap(scope.Queries)
	scope.Resources = cloneMap(scope.Resources)
	scope.Invalidations = append([]Invalidation{}, scope.Invalidations...)
	return scope
}

func cloneSet[T comparable](source map[T]struct{}) map[T]struct{} {
	out := make(map[T]struct{}, len(source))
	for key := range source {
		out[key] = struct{}{}
	}
	return out
}

func cloneMap[K comparable, V any](source map[K]V) map[K]V {
	out := make(map[K]V, len(source))
	for key, value := range source {
		out[key] = value
	}
	return out
}

func estimateGoBytes(scope *ComponentScope) int {
	if scope == nil {
		return 0
	}
	return len(scope.States)*96 + len(scope.Actions)*64 + len(scope.Effects)*64 + len(scope.Queries)*80 + len(scope.Resources)*96 + len(scope.DOMNodes)*16
}

var ErrNoActiveComponent = errors.New("no active component scope")

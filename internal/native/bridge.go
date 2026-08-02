package native

import (
	"context"
	"fmt"
)

type Bridge struct {
	runtime    *Runtime
	components map[ComponentID]ComponentID
}

func NewBridge(runtime *Runtime) *Bridge {
	return &Bridge{
		runtime:    runtime,
		components: map[ComponentID]ComponentID{},
	}
}

func (b *Bridge) RegisterComponent(meta NativeComponentMeta) (ComponentID, error) {
	component := b.runtime.RegisterComponent(ComponentMeta{
		Name:         meta.Name,
		DefinitionID: DefinitionID(meta.DefinitionID),
		ParentID:     b.components[ComponentID(meta.ParentID)],
		Source:       meta.Source,
	})
	b.components[ComponentID(meta.ID)] = component
	return component, nil
}

func (b *Bridge) BindState(component ComponentID, state StateID, name string, privacy string) error {
	resolved, err := b.resolve(component)
	if err != nil {
		return err
	}
	return b.runtime.BindState(resolved, state, name, privacy)
}

func (b *Bridge) BindAction(component ComponentID, action ActionID, name string) error {
	resolved, err := b.resolve(component)
	if err != nil {
		return err
	}
	return b.runtime.BindAction(resolved, action, name)
}

func (b *Bridge) BindEffect(component ComponentID, effect EffectID, name string) error {
	resolved, err := b.resolve(component)
	if err != nil {
		return err
	}
	return b.runtime.BindEffect(resolved, effect, name)
}

func (b *Bridge) BindQuery(component ComponentID, query QueryID, name string) error {
	resolved, err := b.resolve(component)
	if err != nil {
		return err
	}
	return b.runtime.BindQuery(resolved, query, name)
}

func (b *Bridge) BindServerAction(action ActionID, name string) {
	b.runtime.BindServerAction(action, name)
}

func (b *Bridge) BindDOMNode(component ComponentID, handle V8Handle) error {
	resolved, err := b.resolve(component)
	if err != nil {
		return err
	}
	return b.runtime.BindDOMNode(resolved, handle)
}

func (b *Bridge) InvalidateComponent(component ComponentID, sourceID uint64, causeType string, cause CauseID) error {
	resolved, err := b.resolve(component)
	if err != nil {
		return err
	}
	return b.runtime.InvalidateComponent(resolved, sourceID, causeType, cause)
}

func (b *Bridge) EnterAction(component ComponentID, action ActionID, name string) (CauseID, error) {
	resolved, err := b.resolve(component)
	if err != nil {
		return 0, err
	}
	if err := b.runtime.BindAction(resolved, action, name); err != nil {
		return 0, err
	}
	return b.runtime.EnterAction(resolved, action, name)
}

func (b *Bridge) ExitAction(ctx context.Context, cause CauseID) error {
	return b.runtime.ExitAction(ctx, cause)
}

func (b *Bridge) RecordStateWrite(component ComponentID, state StateID, value Value, cause CauseID) error {
	resolved, err := b.resolve(component)
	if err != nil {
		return err
	}
	return b.runtime.RecordStateWrite(resolved, state, value, cause)
}

func (b *Bridge) RegisterResource(component ComponentID, resource ResourceID, kind string, name string, cause CauseID) error {
	resolved, err := b.resolve(component)
	if err != nil {
		return err
	}
	return b.runtime.RegisterResource(resolved, resource, kind, name, cause)
}

func (b *Bridge) CloseResource(component ComponentID, resource ResourceID) error {
	resolved, err := b.resolve(component)
	if err != nil {
		return err
	}
	return b.runtime.CloseResource(resolved, resource)
}

func (b *Bridge) MemoryReport(component ComponentID) (MemoryReport, error) {
	resolved, err := b.resolve(component)
	if err != nil {
		return MemoryReport{}, err
	}
	return b.runtime.MemoryReport(resolved)
}

func (b *Bridge) resolve(component ComponentID) (ComponentID, error) {
	resolved, ok := b.components[component]
	if !ok {
		return 0, fmt.Errorf("unregistered mapper component %d", component)
	}
	return resolved, nil
}

type NativeComponentMeta struct {
	ID           uint64
	Name         string
	DefinitionID uint64
	ParentID     uint64
	Source       string
}

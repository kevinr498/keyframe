package native

import "time"

type ComponentID uint64
type DefinitionID uint64
type StateID uint64
type ActionID uint64
type ResourceID uint64
type EffectID uint64
type QueryID uint64
type RouteID uint64
type CauseID uint64
type ScopeToken uint64
type V8Handle uint64

type ComponentMeta struct {
	Name         string
	DefinitionID DefinitionID
	ParentID     ComponentID
	Source       string
}

type ComponentScope struct {
	ID            ComponentID
	DefinitionID  DefinitionID
	ParentID      ComponentID
	Name          string
	DOMNodes      map[V8Handle]struct{}
	States        map[StateID]StateCell
	Actions       map[ActionID]ActionMeta
	Effects       map[EffectID]EffectMeta
	Queries       map[QueryID]QueryMeta
	Resources     map[ResourceID]ResourceMeta
	Invalidations []Invalidation
	CreatedAt     time.Time
	ClosedAt      *time.Time
}

type StateCell struct {
	ID        StateID
	Name      string
	Privacy   string
	CreatedAt time.Time
	UpdatedAt time.Time
	Value     Value
}

type ActionMeta struct {
	ID        ActionID
	Name      string
	Kind      string
	CreatedAt time.Time
}

type EffectMeta struct {
	ID        EffectID
	Name      string
	CreatedAt time.Time
	ClosedAt  *time.Time
}

type QueryMeta struct {
	ID        QueryID
	Name      string
	CreatedAt time.Time
	ClosedAt  *time.Time
}

type ResourceMeta struct {
	ID        ResourceID
	Kind      string
	Name      string
	CreatedAt time.Time
	ClosedAt  *time.Time
}

type RouteMeta struct {
	ID        RouteID
	Path      string
	Component ComponentID
	CreatedAt time.Time
}

type Invalidation struct {
	ComponentID ComponentID
	SourceID    uint64
	CauseType   string
	CauseID     CauseID
	CreatedAt   time.Time
}

type Value struct {
	Kind  string
	Bytes int
	Text  string
}

type InteractionTrace struct {
	ID          CauseID
	ComponentID ComponentID
	ActionID    ActionID
	Name        string
	StartedAt   time.Time
	EndedAt     *time.Time
	Events      []TraceEvent
}

type TraceEvent struct {
	Type        string
	ComponentID ComponentID
	StateID     StateID
	ResourceID  ResourceID
	ActionID    ActionID
	CauseID     CauseID
	Timestamp   time.Time
	Attributes  map[string]any
}

type MemoryReport struct {
	ComponentID          ComponentID
	DirectGoBytes        int
	ObservableStateBytes int
	RetainedHandleCount  int
	DOMNodeCount         int
	SharedBytes          int
	Confidence           string
	Note                 string
}

type CleanupReport struct {
	ComponentID        ComponentID
	ReleasedHandles    int
	RemainingResources []ResourceMeta
	ClosedAt           time.Time
}

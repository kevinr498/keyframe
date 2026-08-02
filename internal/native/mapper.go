package native

import "context"

type ObjectHandle struct {
	ID       V8Handle
	Kind     string
	Category string
}

type JSValue struct {
	Handle *ObjectHandle
	Value  Value
}

type V8Mapper interface {
	CurrentComponent() ComponentID
	RegisterComponent(meta ComponentMeta) (ComponentID, error)
	BindObject(component ComponentID, object ObjectHandle) error
	BindDOMNode(component ComponentID, node ObjectHandle) error
	BindState(component ComponentID, state StateID, name string, privacy string) error
	BindAction(component ComponentID, action ActionID, name string) error
	EnterScope(component ComponentID) (ScopeToken, error)
	ExitScope(token ScopeToken) error
	CallJS(ctx context.Context, function V8Handle, args []JSValue) (JSValue, error)
	ResolvePromise(ctx context.Context, promise V8Handle, value JSValue) error
	Release(handle V8Handle) error
}

type RuntimeExporter interface {
	ExportTrace(context.Context, InteractionTrace) error
	ExportComponent(context.Context, ComponentScope) error
}

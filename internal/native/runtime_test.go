package native

import (
	"context"
	"testing"
)

type captureExporter struct {
	traces []InteractionTrace
}

func (e *captureExporter) ExportTrace(_ context.Context, trace InteractionTrace) error {
	e.traces = append(e.traces, trace)
	return nil
}

func (e *captureExporter) ExportComponent(context.Context, ComponentScope) error {
	return nil
}

func TestRuntimeBuildsComponentGraphAndMemoryReport(t *testing.T) {
	exporter := &captureExporter{}
	runtime := NewRuntime(exporter)
	component := runtime.RegisterComponent(ComponentMeta{
		Name:         "CheckoutButton",
		DefinitionID: 418,
	})

	if err := runtime.BindDOMNode(component, 932); err != nil {
		t.Fatal(err)
	}
	if err := runtime.BindState(component, 72, "loading", "public"); err != nil {
		t.Fatal(err)
	}
	if err := runtime.BindAction(component, 885, "checkout"); err != nil {
		t.Fatal(err)
	}
	if err := runtime.BindEffect(component, 22, "updatePrice"); err != nil {
		t.Fatal(err)
	}
	if err := runtime.BindQuery(component, 44, "ProductById"); err != nil {
		t.Fatal(err)
	}

	cause, err := runtime.EnterAction(component, 885, "checkout")
	if err != nil {
		t.Fatal(err)
	}
	if err := runtime.RecordStateWrite(component, 72, Value{Kind: "boolean", Bytes: 4, Text: "true"}, cause); err != nil {
		t.Fatal(err)
	}
	if err := runtime.RegisterResource(component, 991, "request", "POST /checkout", cause); err != nil {
		t.Fatal(err)
	}
	if err := runtime.InvalidateComponent(component, 72, "state", cause); err != nil {
		t.Fatal(err)
	}
	if err := runtime.ExitAction(context.Background(), cause); err != nil {
		t.Fatal(err)
	}

	if len(exporter.traces) != 1 {
		t.Fatalf("exported traces = %d, want 1", len(exporter.traces))
	}
	if got := len(exporter.traces[0].Events); got == 0 {
		t.Fatal("expected trace events")
	}

	report, err := runtime.MemoryReport(component)
	if err != nil {
		t.Fatal(err)
	}
	if report.ObservableStateBytes == 0 {
		t.Fatalf("expected state bytes in report: %+v", report)
	}
	if report.RetainedHandleCount != 1 {
		t.Fatalf("retained handles = %d, want 1", report.RetainedHandleCount)
	}

	snapshot, err := runtime.ComponentSnapshot(component)
	if err != nil {
		t.Fatal(err)
	}
	if len(snapshot.Effects) != 1 {
		t.Fatalf("effects = %d, want 1", len(snapshot.Effects))
	}
	if len(snapshot.Queries) != 1 {
		t.Fatalf("queries = %d, want 1", len(snapshot.Queries))
	}
	if len(snapshot.Invalidations) != 1 {
		t.Fatalf("invalidations = %d, want 1", len(snapshot.Invalidations))
	}
}

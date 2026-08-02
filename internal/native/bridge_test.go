package native

import (
	"context"
	"testing"
)

func TestBridgeMapsFrameworkIDsToGoRuntimeScopes(t *testing.T) {
	runtime := NewRuntime(nil)
	bridge := NewBridge(runtime)

	if _, err := bridge.RegisterComponent(NativeComponentMeta{
		ID:           7,
		Name:         "CheckoutButton",
		DefinitionID: 418,
	}); err != nil {
		t.Fatal(err)
	}

	if err := bridge.BindState(7, 72, "loading", "public"); err != nil {
		t.Fatal(err)
	}
	if err := bridge.BindEffect(7, 22, "refreshInventory"); err != nil {
		t.Fatal(err)
	}
	if err := bridge.BindQuery(7, 44, "Cart"); err != nil {
		t.Fatal(err)
	}
	cause, err := bridge.EnterAction(7, 885, "checkout")
	if err != nil {
		t.Fatal(err)
	}
	if err := bridge.RecordStateWrite(7, 72, Value{Kind: "boolean", Bytes: 4, Text: "true"}, cause); err != nil {
		t.Fatal(err)
	}
	if err := bridge.RegisterResource(7, 991, "request", "POST /checkout", cause); err != nil {
		t.Fatal(err)
	}
	if err := bridge.InvalidateComponent(7, 72, "state", cause); err != nil {
		t.Fatal(err)
	}
	if err := bridge.ExitAction(context.Background(), cause); err != nil {
		t.Fatal(err)
	}

	report, err := bridge.MemoryReport(7)
	if err != nil {
		t.Fatal(err)
	}
	if report.ObservableStateBytes != 4 {
		t.Fatalf("state bytes = %d, want 4", report.ObservableStateBytes)
	}
}

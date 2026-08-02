package manifest

import (
	"os"
	"path/filepath"
	"testing"
)

func TestScanFindsComponentsAndActions(t *testing.T) {
	dir := t.TempDir()
	source := filepath.Join(dir, "ReservationForm.tsx")
	err := os.WriteFile(source, []byte(`
export const ReservationForm = component("ReservationForm", () => {
  const submit = action("reservation.submit", async () => {});
});
`), 0o600)
	if err != nil {
		t.Fatal(err)
	}

	file, err := Scan("project", "release", dir)
	if err != nil {
		t.Fatal(err)
	}

	if got := len(file.Components); got != 1 {
		t.Fatalf("components length = %d, want 1", got)
	}
	if got := file.Components[0].ID; got != "ReservationForm" {
		t.Fatalf("component id = %q", got)
	}
	if got := len(file.Actions); got != 1 {
		t.Fatalf("actions length = %d, want 1", got)
	}
	if got := file.Actions[0].ID; got != "reservation.submit" {
		t.Fatalf("action id = %q", got)
	}
}

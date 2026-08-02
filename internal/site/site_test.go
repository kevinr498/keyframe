package site

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestScanBuildsSEOManifest(t *testing.T) {
	dir := t.TempDir()
	err := os.MkdirAll(filepath.Join(dir, "reserve"), 0o700)
	if err != nil {
		t.Fatal(err)
	}
	err = os.WriteFile(filepath.Join(dir, "reserve", "index.md"), []byte(`---
title: "Reserve A Truck"
description: "Reserve a production slot for the electric utility truck."
image: "https://example.com/og.jpg"
---

# Reserve
`), 0o600)
	if err != nil {
		t.Fatal(err)
	}

	manifest, err := Scan(dir, "https://example.com")
	if err != nil {
		t.Fatal(err)
	}
	if got := len(manifest.Pages); got != 1 {
		t.Fatalf("pages length = %d, want 1", got)
	}
	page := manifest.Pages[0]
	if page.Route != "/reserve" {
		t.Fatalf("route = %q, want /reserve", page.Route)
	}
	if page.SEO.Canonical != "https://example.com/reserve" {
		t.Fatalf("canonical = %q", page.SEO.Canonical)
	}
	if !strings.Contains(page.Head, `<meta property="og:image"`) {
		t.Fatalf("head missing og image:\n%s", page.Head)
	}
}

func TestScanRequiresTitleAndDescription(t *testing.T) {
	dir := t.TempDir()
	err := os.WriteFile(filepath.Join(dir, "index.md"), []byte(`---
title: ""
---
`), 0o600)
	if err != nil {
		t.Fatal(err)
	}

	_, err = Scan(dir, "https://example.com")
	if err == nil {
		t.Fatal("expected validation error")
	}
	if !strings.Contains(err.Error(), "description is required") {
		t.Fatalf("unexpected error: %v", err)
	}
}

package jsbridge

import (
	"strings"
	"testing"
)

func TestBootstrapConfiguresRuntime(t *testing.T) {
	code := Bootstrap(Options{
		Endpoint:  "/rum",
		SessionID: "session-123",
	})

	for _, want := range []string{
		`import { configureRuntime, createHttpSink } from "@keyframe/core";`,
		`sessionId: "session-123"`,
		`createHttpSink("/rum")`,
	} {
		if !strings.Contains(code, want) {
			t.Fatalf("bootstrap code missing %q:\n%s", want, code)
		}
	}
}

func TestBootstrapEscapesJavaScriptStrings(t *testing.T) {
	code := Bootstrap(Options{
		Endpoint:  `/rum?next="quoted"`,
		SessionID: `session-"quoted"`,
	})

	if !strings.Contains(code, `sessionId: "session-\"quoted\""`) {
		t.Fatalf("session id was not escaped:\n%s", code)
	}
	if !strings.Contains(code, `createHttpSink("/rum?next=\"quoted\"")`) {
		t.Fatalf("endpoint was not escaped:\n%s", code)
	}
}

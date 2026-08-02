package jsbridge

import (
	"encoding/json"
	"fmt"
)

type Options struct {
	Endpoint  string
	SessionID string
}

func Bootstrap(options Options) string {
	endpoint, _ := json.Marshal(options.Endpoint)
	sessionID, _ := json.Marshal(options.SessionID)

	return fmt.Sprintf(`import { configureRuntime, createHttpSink } from "@keyframe/core";

configureRuntime({
  sessionId: %s,
  sink: createHttpSink(%s),
});
`, sessionID, endpoint)
}

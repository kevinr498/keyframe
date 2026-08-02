package trace

import (
	"strings"
	"testing"
)

func TestBatchValidate(t *testing.T) {
	batch := Batch{
		SessionID: "session",
		Events: []Event{
			{
				ID:        "event",
				TraceID:   "trace",
				Type:      "action.started",
				Name:      "reservation.submit",
				Timestamp: 1,
			},
		},
	}

	if err := batch.Validate(); err != nil {
		t.Fatal(err)
	}
}

func TestWriteNDJSON(t *testing.T) {
	var builder strings.Builder
	_, err := WriteNDJSON(&builder, []Event{
		{
			ID:        "event",
			TraceID:   "trace",
			Type:      "action.started",
			Name:      "reservation.submit",
			Timestamp: 1,
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	if got := builder.String(); !strings.Contains(got, `"reservation.submit"`) {
		t.Fatalf("missing event: %s", got)
	}
}

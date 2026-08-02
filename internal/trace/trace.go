package trace

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
)

type Event struct {
	ID         string         `json:"id"`
	TraceID    string         `json:"traceId"`
	Type       string         `json:"type"`
	Name       string         `json:"name"`
	Timestamp  int64          `json:"timestamp"`
	DurationMS float64        `json:"durationMs,omitempty"`
	Result     string         `json:"result,omitempty"`
	Attributes map[string]any `json:"attributes,omitempty"`
}

type Batch struct {
	SessionID string  `json:"sessionId"`
	ProjectID string  `json:"projectId,omitempty"`
	Release   string  `json:"release,omitempty"`
	Route     string  `json:"route,omitempty"`
	Events    []Event `json:"events"`
}

func (b Batch) Validate() error {
	if b.SessionID == "" {
		return errors.New("missing sessionId")
	}
	if len(b.Events) == 0 {
		return errors.New("missing events")
	}
	for index, event := range b.Events {
		if event.ID == "" {
			return fmt.Errorf("event %d missing id", index)
		}
		if event.TraceID == "" {
			return fmt.Errorf("event %d missing traceId", index)
		}
		if event.Type == "" {
			return fmt.Errorf("event %d missing type", index)
		}
		if event.Name == "" {
			return fmt.Errorf("event %d missing name", index)
		}
		if event.Timestamp == 0 {
			return fmt.Errorf("event %d missing timestamp", index)
		}
	}
	return nil
}

func WriteNDJSON(writer io.Writer, events []Event) (int, error) {
	total := 0
	for _, event := range events {
		before := countingWriter{writer: writer}
		if err := json.NewEncoder(&before).Encode(event); err != nil {
			return total, err
		}
		total += before.count
	}
	return total, nil
}

type countingWriter struct {
	writer io.Writer
	count  int
}

func (w *countingWriter) Write(data []byte) (int, error) {
	n, err := w.writer.Write(data)
	w.count += n
	return n, err
}

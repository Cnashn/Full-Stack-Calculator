package httpapi_test

import (
	"bytes"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"reflect"
	"testing"
	"testing/fstest"

	"github.com/Cnashn/Full-Stack-Calculator/backend/internal/httpapi"
)

const contractFile = "../../../contract/examples.json"

type example struct {
	Name     string          `json:"name"`
	Method   string          `json:"method"`
	Path     string          `json:"path"`
	Body     json.RawMessage `json:"body"`
	Status   int             `json:"status"`
	Response any             `json:"response"`
}

func loadExamples(t *testing.T) []example {
	t.Helper()
	raw, err := os.ReadFile(contractFile)
	if err != nil {
		t.Fatalf("read contract: %v", err)
	}
	var examples []example
	if err := json.Unmarshal(raw, &examples); err != nil {
		t.Fatalf("parse contract: %v", err)
	}
	return examples
}

func send(t *testing.T, baseURL string, ex example) *http.Response {
	t.Helper()
	var body io.Reader
	if string(ex.Body) != "null" {
		body = bytes.NewReader(ex.Body)
	}
	req, err := http.NewRequest(ex.Method, baseURL+ex.Path, body)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	t.Cleanup(func() { resp.Body.Close() })
	return resp
}

func TestServerHonorsTheAPIContract(t *testing.T) {
	server := httptest.NewServer(httpapi.NewRouter(slog.New(slog.NewTextHandler(io.Discard, nil)), fstest.MapFS{}))
	defer server.Close()

	for _, ex := range loadExamples(t) {
		t.Run(ex.Name, func(t *testing.T) {
			resp := send(t, server.URL, ex)

			if resp.StatusCode != ex.Status {
				t.Errorf("status = %d, want %d", resp.StatusCode, ex.Status)
			}
			if got := resp.Header.Get("Content-Type"); got != "application/json" {
				t.Errorf("Content-Type = %q, want application/json", got)
			}
			if got := resp.Header.Get("X-Content-Type-Options"); got != "nosniff" {
				t.Errorf("security headers missing: X-Content-Type-Options = %q", got)
			}
			var got any
			if err := json.NewDecoder(resp.Body).Decode(&got); err != nil {
				t.Fatalf("response is not JSON: %v", err)
			}
			if !reflect.DeepEqual(got, ex.Response) {
				t.Errorf("response = %v, want %v", got, ex.Response)
			}
		})
	}
}

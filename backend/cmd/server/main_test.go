package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"log/slog"
	"net"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"
)

type syncBuffer struct {
	mu  sync.Mutex
	buf bytes.Buffer
}

func (s *syncBuffer) Write(p []byte) (int, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.buf.Write(p)
}

func (s *syncBuffer) String() string {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.buf.String()
}

func envWithPort(port string) func(string) string {
	return func(key string) string {
		if key == "PORT" {
			return port
		}
		return ""
	}
}

func waitForAddr(t *testing.T, logs *syncBuffer) string {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		scanner := bufio.NewScanner(strings.NewReader(logs.String()))
		for scanner.Scan() {
			var line struct {
				Msg  string `json:"msg"`
				Addr string `json:"addr"`
			}
			if json.Unmarshal(scanner.Bytes(), &line) == nil && line.Msg == "server started" {
				_, port, err := net.SplitHostPort(line.Addr)
				if err != nil {
					t.Fatalf("bad addr in log: %q", line.Addr)
				}
				return "http://127.0.0.1:" + port
			}
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("server did not start; logs: %s", logs)
	return ""
}

func TestRunServesRequestsAndShutsDownOnCancel(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	logs := &syncBuffer{}
	done := make(chan error, 1)
	go func() { done <- run(ctx, envWithPort("0"), logs) }()

	baseURL := waitForAddr(t, logs)
	resp, err := http.Post(baseURL+"/api/v1/add", "application/json", strings.NewReader(`{"a":"2","b":"3"}`))
	if err != nil {
		t.Fatalf("request to running server failed: %v", err)
	}
	var body struct{ Result string }
	_ = json.NewDecoder(resp.Body).Decode(&body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK || body.Result != "5" {
		t.Fatalf("got %d %q, want 200 \"5\"", resp.StatusCode, body.Result)
	}

	cancel()
	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("run returned %v, want nil after clean shutdown", err)
		}
	case <-time.After(shutdownTimeout + time.Second):
		t.Fatal("run did not return after cancel")
	}
	if !strings.Contains(logs.String(), "shutting down") {
		t.Errorf("expected shutdown log, got: %s", logs)
	}
}

func TestRunFailsOnInvalidPort(t *testing.T) {
	err := run(context.Background(), envWithPort("not-a-port"), &syncBuffer{})
	if err == nil || !strings.Contains(err.Error(), "listen on port not-a-port") {
		t.Fatalf("error = %v, want listen error", err)
	}
}

func TestNewServerSetsAllTimeouts(t *testing.T) {
	s := newServer(http.NotFoundHandler(), slog.New(slog.NewJSONHandler(&syncBuffer{}, nil)))
	if s.ErrorLog == nil {
		t.Error("ErrorLog is not set, net/http errors would bypass slog")
	}
	timeouts := map[string]time.Duration{
		"ReadHeaderTimeout": s.ReadHeaderTimeout,
		"ReadTimeout":       s.ReadTimeout,
		"WriteTimeout":      s.WriteTimeout,
		"IdleTimeout":       s.IdleTimeout,
	}
	for name, d := range timeouts {
		if d <= 0 {
			t.Errorf("%s is not set", name)
		}
	}
}

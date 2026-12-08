package web

import (
	"io/fs"
	"testing"
)

func TestFilesExposesIndexAtRoot(t *testing.T) {
	if _, err := fs.Stat(Files(), "index.html"); err != nil {
		t.Fatalf("index.html missing from embedded files: %v", err)
	}
}

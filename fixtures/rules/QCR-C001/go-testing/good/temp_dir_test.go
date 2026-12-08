package shop

import (
	"os"
	"testing"
)

func TestExport(t *testing.T) {
	dir, err := os.MkdirTemp("", "export")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(dir)
	if Export(dir) != nil {
		t.Error("export failed")
	}
}

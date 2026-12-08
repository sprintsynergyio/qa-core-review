package shop

import (
	"os"
	"testing"
)

func TestExport(t *testing.T) {
	dir, err := os.MkdirTemp("", "export") // expect: QCR-C001
	if err != nil {
		t.Fatal(err)
	}
	if Export(dir) != nil {
		t.Error("export failed")
	}
}

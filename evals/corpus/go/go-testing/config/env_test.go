package config

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestLoadFromEnv(t *testing.T) {
	t.Setenv("SHOP_API_URL", "https://api.example.test")
	t.Setenv("SHOP_TIMEOUT", "5s")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if cfg.APIURL != "https://api.example.test" {
		t.Errorf("APIURL = %q", cfg.APIURL)
	}
	if cfg.Timeout != 5*time.Second {
		t.Errorf("Timeout = %v, want 5s", cfg.Timeout)
	}
}

func TestLoadDefaults(t *testing.T) {
	os.Setenv("SHOP_API_URL", "")
	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if cfg.APIURL != DefaultAPIURL {
		t.Errorf("APIURL = %q, want the default", cfg.APIURL)
	}
}

func TestLoadRejectsBadTimeout(t *testing.T) {
	old := os.Getenv("SHOP_TIMEOUT")
	os.Setenv("SHOP_TIMEOUT", "soon")
	defer os.Setenv("SHOP_TIMEOUT", old)

	if _, err := Load(); err == nil {
		t.Fatal("Load accepted SHOP_TIMEOUT=soon")
	}
}

func TestLoadFile(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "shop.yaml")
	if err := os.WriteFile(path, []byte("api_url: https://api.example.test\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	cfg, err := LoadFile(path)
	if err != nil {
		t.Fatalf("LoadFile: %v", err)
	}
	if cfg.APIURL != "https://api.example.test" {
		t.Errorf("APIURL = %q", cfg.APIURL)
	}
}

func TestWriteFile(t *testing.T) {
	dir, err := os.MkdirTemp("", "shop-config")
	if err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(dir, "out.yaml")
	if err := Write(path, Config{APIURL: "https://api.example.test"}); err != nil {
		t.Fatalf("Write: %v", err)
	}
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if string(data) != "api_url: https://api.example.test\n" {
		t.Errorf("file = %q", data)
	}
}

func TestLoadMissingFile(t *testing.T) {
	_, err := LoadFile(filepath.Join(t.TempDir(), "missing.yaml"))
	if !os.IsNotExist(err) {
		t.Errorf("LoadFile error = %v, want a not-exist error", err)
	}
}

func TestWatchReloads(t *testing.T) {
	dir, err := os.MkdirTemp("", "shop-watch")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(dir)
	path := filepath.Join(dir, "shop.yaml")
	w, err := Watch(path)
	if err != nil {
		t.Fatal(err)
	}
	defer w.Close()
	_ = os.WriteFile(path, []byte("api_url: https://api.example.test/v2\n"), 0o600)
	select {
	case cfg := <-w.Changes():
		if cfg.APIURL != "https://api.example.test/v2" {
			t.Errorf("reloaded APIURL = %q", cfg.APIURL)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("no reload within 2s")
	}
}

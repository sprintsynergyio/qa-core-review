package shop

import (
	"os"
	"testing"
)

func TestLoadFromEnv(t *testing.T) {
	os.Setenv("SHOP_API_URL", "https://api.example.test") // expect: QCR-C001
	if Load().APIURL != "https://api.example.test" {
		t.Error("wrong API URL")
	}
}

package shop

import (
	"testing"
)

func TestLoadFromEnv(t *testing.T) {
	t.Setenv("SHOP_API_URL", "https://api.example.test")
	if Load().APIURL != "https://api.example.test" {
		t.Error("wrong API URL")
	}
}

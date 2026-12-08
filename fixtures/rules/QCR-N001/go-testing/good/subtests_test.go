package shop

import (
	"testing"
)

func TestLogin(t *testing.T) {
	t.Run("standard user", func(t *testing.T) {
		if _, err := Login("standard_user", "secret_sauce"); err != nil {
			t.Fatal(err)
		}
	})
	t.Run("locked user", func(t *testing.T) {
		if _, err := Login("locked_out_user", "secret_sauce"); err == nil {
			t.Fatal("locked user could log in")
		}
	})
}

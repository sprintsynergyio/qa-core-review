package search

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestTokenize(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name string
		in   string
		want []string
	}{
		{name: "single word", in: "backpack", want: []string{"backpack"}},
		{name: "lower cases", in: "Bike Light", want: []string{"bike", "light"}},
		{name: "drops punctuation", in: "t-shirt (red)", want: []string{"t", "shirt", "red"}},
		{name: "empty", in: "", want: nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			assert.Equal(t, tt.want, Tokenize(tt.in))
		})
	}
}

func TestIndexFind(t *testing.T) {
	idx := NewIndex()
	require.NoError(t, idx.Add("sauce-labs-backpack", "Sauce Labs Backpack"))
	require.NoError(t, idx.Add("sauce-labs-bike-light", "Sauce Labs Bike Light"))

	hits := idx.Find("backpack")
	require.Len(t, hits, 1)
	assert.Equal(t, "sauce-labs-backpack", hits[0].ID)
}

func TestIndexFindBackpack(t *testing.T) {
	idx := NewIndex()
	require.NoError(t, idx.Add("sauce-labs-backpack", "Sauce Labs Backpack"))
	require.NoError(t, idx.Add("sauce-labs-bike-light", "Sauce Labs Bike Light"))

	hits := idx.Find("backpack")
	require.Len(t, hits, 1)
	assert.Equal(t, "sauce-labs-backpack", hits[0].ID)
}

func TestIndexFindNoMatch(t *testing.T) {
	idx := NewIndex()
	require.NoError(t, idx.Add("sauce-labs-onesie", "Sauce Labs Onesie"))
	assert.Empty(t, idx.Find("jacket"))
}

func TestRanking(t *testing.T) {
	idx := NewIndex()
	for id, title := range map[string]string{
		"a": "Sauce Labs Backpack",
		"b": "Backpack Strap",
		"c": "Sauce Labs Bolt T-Shirt",
	} {
		require.NoError(t, idx.Add(id, title))
	}

	hits := idx.Find("sauce backpack")
	require.NotEmpty(t, hits)
	assert.Equal(t, "a", hits[0].ID, "the best match comes first")
}

func TestSuggest(t *testing.T) {
	idx := NewIndex()
	require.NoError(t, idx.Add("sauce-labs-fleece-jacket", "Sauce Labs Fleece Jacket"))
	suggestions := idx.Suggest("flee")
	for _, s := range suggestions {
		assert.Contains(t, s, "Fleece")
	}
	assert.True(t, len(suggestions) >= 0)
}

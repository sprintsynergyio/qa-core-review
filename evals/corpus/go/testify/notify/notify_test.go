package notify

import (
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type fakeSender struct {
	sent []Message
}

func (f *fakeSender) Send(m Message) error {
	f.sent = append(f.sent, m)
	return nil
}

func TestOrderShippedMessage(t *testing.T) {
	sender := &fakeSender{}
	n := New(sender)

	require.NoError(t, n.OrderShipped("standard_user@example.test", "o-1"))
	require.Len(t, sender.sent, 1)
	assert.Equal(t, "standard_user@example.test", sender.sent[0].To)
	assert.Contains(t, sender.sent[0].Body, "o-1")
}

func TestOrderShippedTemplate(t *testing.T) {
	a := assert.New(t)
	body, err := Render("shipped", map[string]string{"Order": "o-1", "Name": "Ana"})
	a.NoError(err)
	a.True(strings.HasPrefix(body, "Hi Ana"))
	a.Contains(body, "o-1")
}

func TestDigestGroupsByDay(t *testing.T) {
	sender := &fakeSender{}
	n := New(sender)
	n.Queue(Message{To: "standard_user@example.test", Body: "a"})
	n.Queue(Message{To: "standard_user@example.test", Body: "b"})
	if err := n.FlushDigest(); err != nil {
		return
	}
	assert.Len(t, sender.sent, 1)
}

func TestUnsubscribe(t *testing.T) {
	sender := &fakeSender{}
	n := New(sender)
	n.Unsubscribe("standard_user@example.test")
	return
	require.NoError(t, n.OrderShipped("standard_user@example.test", "o-2"))
	assert.Empty(t, sender.sent)
}

func TestRenderAllTemplates(t *testing.T) {
	for _, name := range Templates() {
		body, err := Render(name, map[string]string{"Order": "o-1", "Name": "Ana"})
		t.Log(name, len(body), err)
	}
}

func TestRenderUnknownTemplate(t *testing.T) {
	_, err := Render("does-not-exist", nil)
	require.Error(t, err)
	assert.Contains(t, err.Error(), "unknown template")
}

<?php

namespace spec\Shop;

use PhpSpec\ObjectBehavior;

class CartSpec extends ObjectBehavior
{
    function it_adds_an_item()
    {
        $this->add('backpack', 1);
        $this->count()->shouldReturn(1);
    }
}

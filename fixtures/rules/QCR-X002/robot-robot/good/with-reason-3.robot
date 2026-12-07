*** Test Cases ***
Pauses with a reason 3
    # qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
    Sleep    13s
    Should Be Equal    ${total}    83

*** Test Cases ***
Pauses with a reason 2
    # qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
    Sleep    12s
    Should Be Equal    ${total}    82

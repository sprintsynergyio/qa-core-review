*** Test Cases ***
Pauses with a reason 1
    # qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
    Sleep    11s
    Should Be Equal    ${total}    81

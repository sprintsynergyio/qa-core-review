*** Test Cases ***
Pauses without a reason 2
    # qa-core-review-disable-next-line QCR-W001 # expect: QCR-X002
    Sleep    2s    # expect: QCR-W001
    Should Be Equal    ${total}    2

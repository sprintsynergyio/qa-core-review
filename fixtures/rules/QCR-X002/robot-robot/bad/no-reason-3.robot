*** Test Cases ***
Pauses without a reason 3
    # qa-core-review-disable-next-line QCR-W001 # expect: QCR-X002
    Sleep    3s    # expect: QCR-W001
    Should Be Equal    ${total}    3

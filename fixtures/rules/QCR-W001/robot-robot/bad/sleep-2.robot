*** Test Cases ***
Pauses 2
    Sleep    2s    # expect: QCR-W001
    Should Be Equal    ${total}    22

*** Test Cases ***
Pauses 3
    Sleep    3s    # expect: QCR-W001
    Should Be Equal    ${total}    23

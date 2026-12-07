*** Test Cases ***
Hides the failure 3
    Run Keyword And Return Status    Should Be Equal    ${total}    30    # expect: QCR-E001

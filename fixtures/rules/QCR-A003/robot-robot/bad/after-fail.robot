*** Test Cases ***
Stops and then checks
    Fail    stop
    Should Be Equal    ${total}    9    # expect: QCR-A003

*** Test Cases ***
Coupon 3 runs
    [Tags]    skip    slow
    Skip If    '${BROWSER}' == 'firefox'    the coupon field differs on Firefox
    Should Be Equal    ${total}    3

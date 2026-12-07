*** Test Cases ***
Coupon 3 is off    # expect: QCR-F002
    [Tags]    robot:skip
    Should Be Equal    ${total}    3

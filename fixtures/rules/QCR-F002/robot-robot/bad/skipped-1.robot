*** Test Cases ***
Coupon 1 is off    # expect: QCR-F002
    [Tags]    robot:skip
    Should Be Equal    ${total}    1

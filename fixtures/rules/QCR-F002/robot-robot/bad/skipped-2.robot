*** Test Cases ***
Coupon 2 is off    # expect: QCR-F002
    [Tags]    coupon
    ...       robot:skip
    Should Be Equal    ${total}    2

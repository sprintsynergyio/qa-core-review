*** Settings ***
Test Tags    coupon    robot:skip

*** Test Cases ***    # expect: QCR-F002
Coupon 3 is off
    Should Be Equal    ${total}    3

Coupon 3 is off again
    Should Be Equal    ${total}    33

*** Test Cases ***
Coupon 2 runs
    IF    ${MAINTENANCE}
        Skip    the shop is down
    END
    Should Be Equal    ${total}    2

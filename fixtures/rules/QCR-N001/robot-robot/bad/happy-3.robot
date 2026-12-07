*** Test Cases ***    # expect: QCR-N001
Adds an item 3
    Should Be Equal    ${total}    3
Totals the cart 3
    Should Be Equal    ${total}    13

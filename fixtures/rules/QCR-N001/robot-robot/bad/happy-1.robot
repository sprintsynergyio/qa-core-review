*** Test Cases ***    # expect: QCR-N001
Adds an item 1
    Should Be Equal    ${total}    1
Totals the cart 1
    Should Be Equal    ${total}    11

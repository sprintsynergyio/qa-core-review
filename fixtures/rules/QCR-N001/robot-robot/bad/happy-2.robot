*** Test Cases ***    # expect: QCR-N001
Adds an item 2
    Should Be Equal    ${total}    2
Totals the cart 2
    Should Be Equal    ${total}    12

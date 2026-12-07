*** Test Cases ***
Every price looks like money 3
    @{prices}=    Get WebElements    css=.inventory_item_price
    FOR    ${price}    IN    @{prices}
        ${text}=    Get Text    ${price}
        Should Match Regexp    ${text}    ^\\$\\d+\\.\\d{2}$    # expect: QCR-A004
    END

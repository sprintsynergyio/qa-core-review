*** Test Cases ***
A later check sits after return
    Log    preparing the cart
    Return
    Should Be Equal    ${cart_count}    0

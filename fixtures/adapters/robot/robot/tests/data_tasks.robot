*** Setting ***
Library          SeleniumLibrary
Default Tags     robot:skip
Test Template    Login should fail

*** Variable ***
${URL}    https://www.saucedemo.com

*** Comment ***
Robot ignores this section.

*** Test Case ***    USER               PASSWORD
Locked user          locked_out_user    secret_sauce
Wrong password       standard_user      wrong
    [Tags]    login

No template here
    [Template]    NONE
    [Tags]    login
    Go To    ${URL}
    Title Should Be    Swag Labs

*** Keyword ***
Login should fail
    [Arguments]    ${user}    ${password}
    Input Text    id=user-name    ${user}
    Input Text    id=password    ${password}
    Click Button    id=login-button
    Page Should Contain    Epic sadface

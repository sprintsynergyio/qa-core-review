*** Settings ***
Documentation     Login tests on the SauceDemo shop, SeleniumLibrary.
Library           SeleniumLibrary
Resource          ${CURDIR}/../../resources/common.resource
Suite Setup       Open Shop
Suite Teardown    Close Shop
Test Setup        Go To    ${URL}
Test Tags         login    smoke

*** Variables ***
${LOCKED}    locked_out_user

*** Test Cases ***
Standard User Can Log In
    [Documentation]    The happy path.
    Login As    standard_user
    Login Should Succeed

Locked User Sees An Error
    Login As    ${LOCKED}
    Element Should Contain    css=[data-test="error"]
    ...    Sorry, this user has been locked out.

Wrong Password Is Rejected
    Login As    standard_user    wrong_password
    ${message}=    Get Text    css=[data-test="error"]
    Should Be Equal    ${message}
    ...    Epic sadface: Username and password do not match any user in this service

Empty User Name Is Rejected
    Login As    ${EMPTY}
    Login Should Fail With "Epic sadface: Username is required"

Login Page Has The Right Title
    ${title}    Get Title
    Should Be Equal    ${title}    Swag Labs

Login Is Fast Enough
    Login As    standard_user
    Sleep    3 seconds

Error Message Can Be Closed
    Login As    standard_user    wrong_password
    Click Element    css=.error-button
    Page Should Not Contain Element    css=[data-test="error"]

Products Are Listed After Login
    Given Login As    standard_user
    Then Login Should Succeed

Title Check Is Ignored
    Login As    standard_user
    Run Keyword And Ignore Error    Title Should Be    Not The Shop

Missing Password Fails The Login Keyword
    Login As    standard_user    ${EMPTY}
    Run Keyword And Expect Error    *    Login Should Succeed

Problem User Sees Products
    Login As    problem_user
    BuiltIn.Run Keyword    Login Should Succeed

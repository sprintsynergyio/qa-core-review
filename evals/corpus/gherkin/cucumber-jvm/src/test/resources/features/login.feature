@ui
Feature: Logging in

  Scenario: The standard user logs in
    Given I am on the login page
    When I log in with "standard_user" and "secret_sauce"
    Then I land on the products page

  Scenario: The locked out user is stopped
    Given I am on the login page
    When I log in with "locked_out_user" and "secret_sauce"
    Then the error says "Epic sadface: Sorry, this user has been locked out."

  Scenario: The login page loads
    Given I am on the login page
    Then the login button is shown

  Scenario: The page has the shop title
    Given I am on the login page
    Then the page title is "Swag Labs"

  Scenario Outline: Users that can log in
    Given I am on the login page
    When I log in with "<user>" and "secret_sauce"
    Then I land on the products page

    Examples:
      | user                    |
      | standard_user           |
      | problem_user            |
      | performance_glitch_user |
      | visual_user             |

  @ignore
  Scenario: The error user sees an error on checkout
    Given I am logged in as "error_user"
    When I check out
    Then the error says "Something went wrong"

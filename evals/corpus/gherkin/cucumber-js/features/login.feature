@login
Feature: Login
  As a shopper
  I want to log in with my account
  So that I can buy products

  Background:
    Given I am on the login page

  @smoke
  Scenario: Standard user logs in
    When I log in as the standard user
    Then I see the products page

  Scenario: Locked out user sees an error
    When I log in as "locked_out_user" with password "secret_sauce"
    Then I see the login error "Epic sadface: Sorry, this user has been locked out."
    And I stay on the login page

  Scenario Outline: Wrong credentials are rejected
    When I log in as "<user>" with password "<password>"
    Then I see the login error "<message>"
    And I stay on the login page

    Examples:
      | user          | password     | message                                                                   |
      | standard_user | wrong        | Epic sadface: Username and password do not match any user in this service |
      | unknown_user  | secret_sauce | Epic sadface: Username and password do not match any user in this service |
      |               | secret_sauce | Epic sadface: Username is required                                        |

  Scenario: User logs out
    When I log in as the standard user
    And I log out
    Then the session is closed

  @wip
  Scenario: Problem user sees the same image for every product
    When I log in as "problem_user" with password "secret_sauce"
    Then every product shows the same image

  Scenario: Password is required
    When I log in as "standard_user" with password ""
    Then I see the login error "Epic sadface: Password is required"

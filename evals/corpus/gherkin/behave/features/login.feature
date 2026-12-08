Feature: Sign in to the shop

  Background:
    Given the login page is open

  Scenario: Standard user signs in
    When I sign in as "standard_user" with "secret_sauce"
    Then the inventory page is shown

  Scenario Outline: Sign in fails with bad credentials
    When I sign in as "<user>" with "<password>"
    Then the error message contains "<text>"

    Examples: Wrong password
      | user          | password | text                  |
      | standard_user | nope     | do not match any user |

    Examples: Locked account
      | user            | password     | text       |
      | locked_out_user | secret_sauce | locked out |

  Scenario: Slow user eventually signs in
    When I sign in as "performance_glitch_user" with "secret_sauce"
    And I wait for the page to settle
    Then the inventory page is shown

  Scenario: Password field hides what is typed
    Then the password field is masked

  Scenario: Sign in with the enter key
    When I type "standard_user" and "secret_sauce" and press enter
    Then I should see the inventory

  Scenario: Signing out returns to the login page
    When I sign in as "standard_user" with "secret_sauce"
    And I log out
    Then I am back on the login page

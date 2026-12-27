import { CommitButton } from './controls'
import type { ScreenProps } from './Demo'

const IES = 'https://ies.ed.gov/ncee/wwc/PracticeGuide/15'
const STRATEGIES = 'https://doi.org/10.1007/s10763-026-10734-3'
const SOURCE = 'https://github.com/anubhavroy06/splitproof'

export function Guide({ onReset, dispatch, go }: Pick<ScreenProps, 'onReset' | 'dispatch' | 'go'>) {
  const preview = () => {
    dispatch({ type: 'labs/preview' })
    go('rules')
  }
  return (
    <div className="screen guide">
      <h1 tabIndex={-1}>Guide</h1>
      <p className="lead">
        A right answer can hide a rule that fails later. Here, learners in grades 5 to 7 build the case that exposes one.
      </p>

      <section>
        <h2>One-minute walkthrough</h2>
        <ol>
          <li>Answer the first puzzle and lock it in.</li>
          <li>Read the two rules, then choose “Design a test”.</li>
          <li>Change the bottom number, predict, and test until Mira and Jo choose opposite sides.</li>
          <li>Pick a reason, then compare three fresh pairs with no help.</li>
          <li>Read the evidence card.</li>
        </ol>
        <p>
          Then break <a href="#rules">two more rules</a>, or work out which rule the <a href="#mystery">Mystery Player</a> is using.
        </p>
      </section>

      <section>
        <h2>For teachers</h2>
        <ul>
          <li>Mira, Jo, Sam, Ravi and the Mystery Player are invented, and their choices are scripted. They do not describe your student.</li>
          <li>Ask “What did your test show about Jo’s rule?” before you talk about the answer.</li>
          <li>Hints and guided solutions are allowed. The card records them next to the result.</li>
          <li>Choosing a reason from a list is weaker evidence than explaining it aloud, so ask for both.</li>
          <li>
            Use the <a href="./teacher.html">printable teacher sheet</a> for a follow-up about a week later. Its last page has the
            solution.
          </li>
        </ul>
        <CommitButton onClick={preview}>Open all three rule labs</CommitButton>
        <p className="small">Learners unlock the second and third rule by breaking the first one.</p>
      </section>

      <section>
        <h2>What this is based on</h2>
        <p>
          The <a href={IES}>IES practice guide on fractions</a> recommends number lines and work on comparing fractions. A{' '}
          <a href={STRATEGIES}>2026 study of university students</a> examines whole-number and gap strategies for comparing fractions. Those sources informed the design.
          They did not test SplitProof, and no learning gains have been measured.
        </p>
      </section>

      <section>
        <h2>Privacy</h2>
        <p>
          Your answers stay in this page’s memory and disappear when you reload or close it. There are no accounts, cookies, or
          analytics. The web host may process ordinary request details, such as an IP address, to deliver the page.
        </p>
      </section>

      <section>
        <h2>Start over</h2>
        <p>This clears every answer, hint, and result in this tab.</p>
        <CommitButton onClick={onReset}>Start over</CommitButton>
      </section>

      <p className="small">
        <a href={SOURCE}>Source code</a>. Build {__BUILD_ID__}
      </p>
    </div>
  )
}

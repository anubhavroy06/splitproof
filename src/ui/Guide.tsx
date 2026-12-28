import { CommitButton } from './controls'
import { MODEL_FEEDBACK_APPROVED } from '../shared/release'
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
          <li>
            Use <a href="#class">Class</a> to run a quick vote and see which reasons sit behind the same answer. The{' '}
            <a href="#sample">sample class</a> shows how it looks.
          </li>
          <li>Choosing a reason from a list is weaker evidence than explaining it aloud, so ask for both.</li>
          <li>
            Print the <a href="./teacher.html">20-minute lesson plan</a>, the <a href="./rule-guide.html">guide to the three rules</a>,
            and <a href="./follow-up.html">two matched follow-up sheets</a> with answers.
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
        <h3>On this device</h3>
        <p>
          Your answers in Learn and Mystery Player stay in this page. They disappear when you reload or close it. Words you write
          stay here too, unless you choose to ask the AI. There are no accounts, cookies, or trackers.
        </p>
        <p>
          “Read aloud” uses a voice stored on this device. If there is no English voice here, the button does not appear. A challenge
          link holds only a rule and two fractions.
        </p>
        <p>
          “Check my explanation” looks for mistakes in number steps, such as 5/8 = 30/56. It works on this device and sends nothing. It
          cannot judge your whole reason.{' '}
          {MODEL_FEEDBACK_APPROVED
            ? 'You can then choose to ask the AI. That sends your words to an AI on Cloudflare, which picks one of a few set replies. It can be wrong, and it never changes your answers. SplitProof does not save the words, so leave out names and anything private.'
            : 'AI feedback is switched off in this version.'}
        </p>
        <h3>If you join a class</h3>
        <ul>
          <li>SplitProof sends your choice, how sure you are, and the reason you picked. It never asks for your name.</li>
          <li>
            Your teacher sees totals for the class. They do not see which answer was yours, but in a small class
            they might be able to guess.
          </li>
          <li>This tab keeps a secret key, so a reload does not lose your place. Closing the tab removes it.</li>
          <li>Nobody can open a class after 24 hours. Your teacher can end it sooner, and that deletes the votes.</li>
          <li>
            Votes from a class that was never ended stay in the database, closed, until the next cleanup. Cleanup runs when someone
            starts or ends a class.
          </li>
          <li>Cloudflare keeps a recovery copy of the database. Deleted votes can stay in it for up to 7 more days.</li>
        </ul>
        <h3>Keeping it fair</h3>
        <p>
          To stop misuse, SplitProof counts how many classes are started or joined from one internet address. It stores a scrambled
          code made from the address and the date, never the address. The count ends within 48 hours, and a later cleanup deletes it.
          Cloudflare runs the site and may process ordinary request details, such as an internet address, to deliver it.
        </p>
        <h3>For schools</h3>
        <p>Your school should review SplitProof before anyone uses Class with children. It has not been checked against any law or policy.</p>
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

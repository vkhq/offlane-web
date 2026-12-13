import { Children, isValidElement, type ReactNode } from 'react';
import { requireFeature } from '@/lib/docs/blocks/features';
import { checkOptionNames, optionRows } from '@/lib/docs/blocks/options';

// <Options tool="compress-video" />: a table of a tool's options, made from
// content/features.json alone, so it says what the app says. An author can
// add a sentence to an option with a child:
//
//   <Options tool="compress-video">
//     <Option name="quality">Lower is smaller, and softer.</Option>
//   </Options>
//
// A tool or option name the app doesn't have stops the build.

interface OptionProps {
  readonly name: string;
  readonly children?: ReactNode;
}

/** An author's sentence about one option. It is drawn by <Options>, in the
 *  option's row, and draws nothing where it is written. */
export function Option(props: OptionProps) {
  void props;
  return null;
}

/** The sentences given as children, by option name. */
function notesOf(children: ReactNode): Map<string, ReactNode> {
  const notes = new Map<string, ReactNode>();
  Children.forEach(children, (child) => {
    if (!isValidElement<Partial<OptionProps>>(child) || typeof child.props.name !== 'string') return;
    notes.set(child.props.name, child.props.children);
  });
  return notes;
}

export function Options({ tool, children }: { tool: string; children?: ReactNode }) {
  const feature = requireFeature(`tool:${tool}`, 'Options');
  const rows = optionRows(feature);
  const notes = notesOf(children);
  checkOptionNames(tool, [...notes.keys()], rows);
  if (rows.length === 0) return null;

  return (
    <div className="docs-table" role="region" aria-label={`${feature.name}’s options`} tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Option</th>
            <th scope="col">Choices</th>
            <th scope="col">Starts as</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const note = notes.get(row.key);
            return (
              <tr key={row.key}>
                <th scope="row">{row.label}</th>
                {row.fixed ? (
                  // A line the tool shows rather than a choice: what it says
                  // takes both columns, as there is nothing to start as.
                  <td colSpan={2}>
                    {row.offers}
                    {note && <div className="docs-option-note">{note}</div>}
                  </td>
                ) : (
                  <>
                    <td>
                      {row.offers}
                      {note && <div className="docs-option-note">{note}</div>}
                    </td>
                    <td>{row.startsAs}</td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

import React from 'react';
import PropTypes from 'prop-types';
import { Modifier, VersionInfo } from './Common';

function Base({
  currentUser = null, object, parent = null, reload = null, children = null, appendElements = null,
  editTitle = null, modifierProps = {},
}) {
  /* eslint-disable react/jsx-props-no-spreading */
  return (
    <div>
      <table>
        <tbody>
          <tr>
            <td>
              {children}
            </td>
            <td>
              <Modifier
                currentUser={currentUser}
                mainObjects={[object]}
                parent={parent}
                editTitle={editTitle}
                reload={reload}
                {...modifierProps}
              />
            </td>
            <td aria-label="Version info">
              <VersionInfo object={object} />
            </td>
          </tr>
        </tbody>
      </table>
      {appendElements}
    </div>
  );
}

Base.propTypes = {
  children: PropTypes.node,
  appendElements: PropTypes.node,
  object: PropTypes.shape().isRequired,
  parent: PropTypes.shape(),
  editTitle: PropTypes.string,
  modifierProps: PropTypes.shape(),
  currentUser: PropTypes.shape(),
  reload: PropTypes.func,
};

export default Base;

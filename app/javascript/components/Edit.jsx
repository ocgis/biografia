import React from 'react';
import PropTypes from 'prop-types';
import { Input } from 'antd';
import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { saveData } from './Requests';
import { addItemReference } from './AddReference';
import { oneName, manyName, showObject } from './Mappings';

const mapObjectToReference = (_type_, id, reference) => {
  if (reference.id1 == null) {
    return {
      ...reference,
      type1: _type_,
      id1: id,
    };
  }
  if (reference.id2 == null) {
    return {
      ...reference,
      type2: _type_,
      id2: id,
    };
  }
  if (((reference.id1 === id) && (reference.type1 === _type_))
      || ((reference.id2 === id) && (reference.type2 === _type_))) {
    return { ...reference };
  }
  console.log('ERROR: Edit: mapObjectToReference: Unexpected reference values', _type_, id, reference); // eslint-disable-line no-console
  return null;
};

class Edit extends React.Component {
  constructor(props) {
    super(props);

    const { extraData, _type_ } = props;
    this.state = {};
    if (extraData != null) {
      this.state = extraData;
    }

    const { reference, referFrom } = this.state;
    if (reference != null) {
      this.state.reference = { ...reference };
    } else if (referFrom != null) {
      this.state.reference = {
        name: _type_,
        id1: referFrom[0].id,
        type1: referFrom[0]._type_,
      };
    }
  }

  render() {
    const handleReferenceSaveResult = (result) => {
      const { onOk } = this.props;
      if (result.error == null) {
        onOk(result);
      } else {
        this.setState({ error: result.error });
      }
    };

    const handleObjectSaveResult = (result) => {
      const { referFrom } = this.state;
      if (result.error == null) {
        const { reference } = this.state;
        const { _type_ } = this.props;
        if (reference == null) {
          const { onOk } = this.props;
          onOk(result);
        } else if (referFrom.length > 1) {
          const { onOk } = this.props;
          const referTo = result[oneName(_type_)];
          const referName = reference.name;
          addItemReference(referTo, referName, null, referFrom, onOk);
        } else if (_type_ !== 'Establishment') {
          if (oneName(_type_) in result) {
            const newReference = mapObjectToReference(
              _type_,
              result[oneName(_type_)].id,
              reference,
            );
            if (newReference != null) {
              saveData('Reference', { reference: newReference }, handleReferenceSaveResult);
            }
          } else {
            const objects = result[manyName(_type_)];
            const references = objects.map((object) => mapObjectToReference(
              _type_,
              object.id,
              ...reference,
            )).filter((o) => o);
            if (references.length > 0) {
              saveData('Reference', { references }, handleReferenceSaveResult);
            }
          }
        } else {
          const { onOk } = this.props;
          onOk(result);
        }
      } else {
        this.setState({ error: result.error });
      }
    };

    const okButtonClicked = () => {
      const { _type_ } = this.props;
      saveData(_type_, this.state, handleObjectSaveResult);
    };

    const closeButtonClicked = () => {
      const { onCancel } = this.props;
      onCancel();
    };

    const onChange = (data) => {
      this.setState(data);
    };

    const { object, formObject: FormObject } = this.props;
    const { error, reference, referFrom } = this.state;

    let referenceElement = null;
    if (referFrom != null) {
      const ShowObject = showObject(referFrom[0]._type_);
      referenceElement = (
        <>
          <table>
            <tbody>
              <tr>
                <td>
                  { 'Refererar till ' }
                  <ShowObject object={referFrom[0]} mode="oneLine" />
                </td>
              </tr>
              <tr>
                <td>
                  Roll:
                </td>
                <td>
                  <Input
                    defaultValue={reference.name}
                    onChange={(event) => {
                      reference.name = event.target.value;
                      // onChange({ note });
                    }}
                  />
                </td>
              </tr>
            </tbody>
          </table>
          <hr />
        </>
      );
    }

    const formReferFrom = referFrom == null ? null : referFrom[0];
    return (
      <div>
        { referenceElement }
        <FormObject object={object} onChange={onChange} referFrom={formReferFrom} />
        <CheckOutlined onClick={okButtonClicked} />
        <CloseOutlined onClick={closeButtonClicked} />
        { error }
      </div>
    );
  }
}
Edit.propTypes = {
  _type_: PropTypes.string.isRequired,
  formObject: PropTypes.func.isRequired,
  onOk: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  object: PropTypes.shape(),
  extraData: PropTypes.shape(),
};
Edit.defaultProps = {
  object: undefined,
  extraData: null,
};

export default Edit;

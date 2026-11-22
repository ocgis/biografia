import React, { createRef } from 'react';
import PropTypes from 'prop-types';
import moment from 'moment';
import {
  Button, Input, List, Tabs,
} from 'antd';
import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import ReactCrop from 'react-image-crop';
import { debounce } from 'throttle-debounce';
import EmbeddedMap from './EmbeddedMap';
import {
  errorText, getRequest, loadData, saveData,
} from './Requests';
import {
  apiUrl, editObject, oneName, manyName, showObject,
} from './Mappings';
import { getPrimaryPosition } from './Position';

const sortPriorityDict = {
  Medium: {
    Person: 1,
    Thing: 2,
    Establishment: 3,
    Address: 4,
  },
};

const sortPriority = (_type_, object) => {
  if (_type_ in sortPriorityDict) {
    if (object._type_ in sortPriorityDict[_type_]) {
      return sortPriorityDict[_type_][object._type_];
    }
  }
  return 99;
};

const searchObjectAttachRelatedObject = (object, relatedObject) => {
  const relatedObjectManyName = manyName(relatedObject._type_);
  const related = {};
  related[relatedObjectManyName] = [{
    ...relatedObject,
    reference: object.reference,
  }];
  const newObject = {
    ...object,
    related,
  };
  return newObject;
};

const searchExtractRelatedFromObject = (object) => {
  const relatedObjects = [];

  if ('related' in object) {
    Object.keys(object.related).forEach((key) => {
      object.related[key].forEach((relatedObject) => {
        // Swap places for main and related
        relatedObjects.push(searchObjectAttachRelatedObject(relatedObject, object));
      });
    });
  }
  return relatedObjects;
};

const searchExtractRelatedFromObjects = (objects) => {
  const relatedObjects = [];
  objects.forEach((object) => {
    relatedObjects.push(...searchExtractRelatedFromObject(object));
  });
  return relatedObjects;
};

const searchHandleHintResponse = (response, prevFound, searchString, onResponse) => {
  const extractRelated = searchExtractRelatedFromObjects(response.data.hint);
  const found = [...extractRelated, ...response.data.hint, ...prevFound];

  onResponse(found, searchString);
};

const searchHandleResponse = (response, searchString, referFrom, onResponse, onError) => {
  if (searchString === response.data.filter) {
    const found = response.data.result;

    if (searchString === '') {
      getRequest(apiUrl(referFrom[0]._type_, referFrom[0].id, 'hint'), (r) => searchHandleHintResponse(r, found, searchString, onResponse), onError);
    } else {
      onResponse(found, searchString);
    }
  }
};

function ReferToEventDate({
  selectedItem,
  referFrom,
  onOk,
  onCancel,
}) {
  const editItem = JSON.parse(JSON.stringify(selectedItem));
  editItem.id = undefined;
  const EditObject = editObject(editItem._type_);
  return (
    <table>
      <tbody>
        <tr>
          <td aria-label="Edit date">
            <EditObject
              object={editItem}
              extraData={{ referFrom: referFrom[0] }}
              onOk={onOk}
              onCancel={onCancel}
            />
          </td>
        </tr>
      </tbody>
    </table>
  );
}
ReferToEventDate.propTypes = {
  selectedItem: PropTypes.shape({}).isRequired,
  referFrom: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  onOk: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};

function ReferToOther({
  selectedItem,
  referFrom,
  currentUser,
  role,
  onRoleChange,
  error = null,
  onOk,
  onCancel,
}) {
  const ShowReferredObject = showObject(referFrom[0]._type_);
  const ShowSelectedObject = showObject(selectedItem._type_);
  return (
    <table>
      <tbody>
        <tr>
          <td>
            { 'Refererar till ' }
            <ShowReferredObject object={referFrom[0]} mode="oneLine" />
          </td>
        </tr>
        <tr>
          <td>
            Roll:
          </td>
          <td aria-label="Input role">
            <Input
              defaultValue={role}
              onChange={onRoleChange}
            />
          </td>
        </tr>
        <tr>
          <td aria-label="Show full object">
            <ShowSelectedObject
              object={selectedItem}
              mode="full"
              currentUser={currentUser}
              reload={() => {}}
            />
          </td>
        </tr>
        <tr>
          <td>
            <CheckOutlined onClick={onOk} />
            <CloseOutlined onClick={onCancel} />
            { error }
          </td>
        </tr>
      </tbody>
    </table>
  );
}
ReferToOther.propTypes = {
  selectedItem: PropTypes.shape({
    _type_: PropTypes.string.isRequired,
  }).isRequired,
  referFrom: PropTypes.arrayOf(PropTypes.shape({
    _type_: PropTypes.string.isRequired,
  })).isRequired,
  currentUser: PropTypes.shape({}).isRequired,
  role: PropTypes.string.isRequired,
  onRoleChange: PropTypes.func.isRequired,
  error: PropTypes.string,
  onOk: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};

function ReferToNew({
  _type_,
  referFrom,
  reference,
  onOk,
  onCancel,
}) {
  const EditObject = editObject(_type_);
  return (
    <table>
      <tbody>
        <tr>
          <td aria-label="Edit object">
            <EditObject
              extraData={{ reference, referFrom: referFrom[0] }}
              onOk={onOk}
              onCancel={onCancel}
            />
          </td>
        </tr>
      </tbody>
    </table>
  );
}
ReferToNew.propTypes = {
  _type_: PropTypes.string.isRequired,
  referFrom: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  reference: PropTypes.shape({}).isRequired,
  onOk: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};

class AddReference extends React.Component {
  constructor(props) {
    super(props);

    const { referFrom } = props;

    this.state = {
      searchString: '',
      found: [],
      selectedItem: null,
      referFrom,
      reference: {
        name: '',
        type1: referFrom[0]._type_,
        id1: referFrom[0].id,
        type2: null,
        id2: null,
        position_in_pictures: [],
      },
      addType: null,
      crop: {
        unit: '%',
      },
      mainRef: createRef(),
      mainHeight: 0,
      bottomRef: createRef(),
    };

    this.clickTimer = null;
  }

  componentDidMount() {
    const onLoaded = (data) => {
      const { referFrom } = this.state;
      this.setState({ referFrom: [data[oneName(referFrom[0]._type_)]] });
    };

    const { referFrom, searchString } = this.state;

    this.search(searchString);

    if (referFrom[0].related == null) {
      loadData(
        apiUrl(referFrom[0]._type_, referFrom[0].id),
        oneName(referFrom[0]._type_),
        onLoaded,
        false,
      );
    }

    window.addEventListener('resize', this.updateHeights);
  }

  componentDidUpdate(_prevProps) {
    this.updateHeights();
  }

  componentWillUnmount() {
    window.removeEventListener('resize', this.updateHeights);
  }

  updateHeights = () => {
    const { mainRef, bottomRef } = this.state;
    let bottomHeight = 0;
    if (bottomRef != null && bottomRef.current != null) {
      const { height } = bottomRef.current.getBoundingClientRect();
      bottomHeight = height;
    }
    if (mainRef != null && mainRef.current != null) {
      const { top } = mainRef.current.getBoundingClientRect();
      const { mainHeight: oldHeight } = this.state;
      const extraMargin = 8;
      const mainHeight = window.innerHeight - top - bottomHeight - extraMargin;
      if (mainHeight !== oldHeight) {
        this.setState({ mainHeight });
      }
    }
  };

  search = (searchString) => {
    const { referFrom } = this.props;
    const encodedSearch = encodeURIComponent(searchString);
    const onError = (error) => this.setState({ error: errorText(error) });
    const onResponse = (found, s) => this.setState({ found, searchString: s });

    getRequest(
      apiUrl('Reference', `list?q=${encodedSearch}`),
      (response) => searchHandleResponse(response, searchString, referFrom, onResponse, onError),
      onError,
    );
  };

  render() {
    const handleResult = (result) => {
      if (result.error == null) {
        const onLoaded = (data) => {
          const { referFrom } = this.state;
          this.setState((prevState) => ({
            referFrom: [data[oneName(referFrom[0]._type_)]],
            selectedItem: null,
            addType: null,
            reference: {
              ...prevState.reference,
              name: '',
              type2: null,
              id2: null,
              position_in_pictures: [],
            },
            crop: {
              unit: '%',
            },
          }));
        };

        const { referFrom } = this.state;

        loadData(
          apiUrl(referFrom[0]._type_, referFrom[0].id),
          oneName(referFrom[0]._type_),
          onLoaded,
          false,
        );
      } else {
        this.setState({ error: result.error });
      }
    };

    const addItemReference = (selectedItem) => {
      const saveReference = (item) => {
        const { reference } = this.state;

        const saveValue = {
          reference: {
            ...reference,
            type2: item._type_,
            id2: item.id,
          },
        };
        saveData('Reference', saveValue, handleResult);
      };

      const handleSaveNewItemResult = (attrName, result) => {
        if (result.error == null) {
          saveReference(result[attrName]);
        } else {
          this.setState({ error: result.error });
        }
      };

      const saveNewItem = (item) => {
        const {
          id: _id, created_at: _created_at, updated_at: _updated_at, _type_, ...newItem
        } = item;
        const saveValue = {};
        if (item._type_ === 'EventDate') {
          newItem.date = moment(newItem.date).utc().format(newItem.mask);
        }
        saveValue[oneName(_type_)] = newItem;
        saveData(
          _type_,
          saveValue,
          (result) => handleSaveNewItemResult(oneName(item._type_), result),
        );
      };

      if (selectedItem._type_ === 'EventDate') {
        saveNewItem(selectedItem);
      } else {
        saveReference(selectedItem);
      }
    };

    const searchObject = debounce(500, this.search);

    const closeButtonClicked = () => {
      const { onOk } = this.props;
      onOk();
    };

    const onSingleClick = (item) => {
      this.setState((prevState) => ({
        selectedItem: item,
        reference: {
          ...prevState.reference,
          name: item._type_,
        },
      }));
    };

    const onDoubleClick = (item) => {
      addItemReference(item, item._type_);
    };

    const onClick = (event, item) => {
      clearTimeout(this.clickTimer);
      if (event.detail === 1) {
        this.clickTimer = setTimeout(() => onSingleClick(item), 300);
      } else if (event.detail === 2) {
        onDoubleClick(item);
      }
    };

    const onCropChange = (_, newCrop) => {
      const { reference } = this.state;
      if (newCrop.width > 0 && newCrop.height > 0) {
        reference.position_in_pictures = [{
          x: newCrop.x * 10.0,
          y: newCrop.y * 10.0,
          width: newCrop.width * 10.0,
          height: newCrop.height * 10.0,
        }];
      } else {
        reference.position_in_pictures = [];
      }
      this.setState({
        reference,
        crop: newCrop,
        error: null,
      });
    };

    const renderItem = (item) => {
      const { currentUser } = this.props;
      const ShowObject = showObject(item._type_);
      return (
        <List.Item onClick={(event) => onClick(event, item)}>
          <span>
            <ShowObject
              object={item}
              mode="oneLine"
              currentUser={currentUser}
              reload={() => {}}
            />
          </span>
        </List.Item>
      );
    };

    const onChange = (value) => {
      searchObject(value.target.value);
    };

    const truncateDate = (obj) => {
      const {
        id: _id,
        created_at: _created_at,
        updated_at: _updated_at,
        reference: _ref_,
        related: _related,
        ...strippedItem
      } = obj;
      if (strippedItem.mask.startsWith('YYYY-MM-DD')) {
        if (strippedItem.timezone_offset != null) {
          strippedItem.date = moment.utc(strippedItem.date).add(strippedItem.timezone_offset, 'm').toISOString();
          strippedItem.timezone_offset = null;
        }
        strippedItem.mask = 'YYYY-MM-DD';
        strippedItem.date = moment.utc(strippedItem.date).startOf('day').toISOString();
      }
      return strippedItem;
    };

    const truncateObject = (obj) => {
      if (obj._type_ === 'EventDate') {
        return truncateDate(obj);
      }
      return obj;
    };

    const makeIgnoredItem = (obj) => {
      const truncated = truncateObject(obj);

      if ('id' in truncated) {
        return { _type_: truncated._type_, id: truncated.id };
      }
      return truncated;
    };

    const { Search } = Input;
    const {
      crop, found, error, searchString, reference, referFrom,
      selectedItem, addType, mainRef, mainHeight, bottomRef,
    } = this.state;

    let ignoredItems = [{ _type_: referFrom[0]._type_, id: referFrom[0].id }];
    if (referFrom[0].related != null) {
      Object.keys(referFrom[0].related).forEach((key) => {
        ignoredItems = ignoredItems
          .concat(referFrom[0].related[key].map((obj) => makeIgnoredItem(obj)));
      });
    }

    if (selectedItem !== null) {
      if (selectedItem._type_ === 'EventDate') {
        return (
          <ReferToEventDate
            selectedItem={selectedItem}
            referFrom={referFrom}
            onOk={handleResult}
            onCancel={() => this.setState((prevState) => ({
              addType: null,
              selectedItem: null,
              reference: {
                ...prevState.reference,
                name: '',
                type2: null,
                id2: null,
                position_in_pictures: [],
              },
              crop: {
                unit: '%',
              },
            }))}
          />
        );
      }

      const { currentUser } = this.props;
      return (
        <ReferToOther
          selectedItem={selectedItem}
          referFrom={referFrom}
          currentUser={currentUser}
          role={reference.name}
          onRoleChange={(event) => this.setState((prevState) => ({
            reference: {
              ...prevState.reference,
              name: event.target.value,
            },
          }))}
          error={error}
          onOk={() => addItemReference(selectedItem)}
          onCancel={() => this.setState({ selectedItem: null })}
        />
      );
    }

    if (addType !== null) {
      return (
        <ReferToNew
          _type_={addType}
          referFrom={referFrom}
          reference={reference}
          onOk={handleResult}
          onCancel={() => this.setState((prevState) => ({
            addType: null,
            selectedItem: null,
            reference: {
              ...prevState.reference,
              name: '',
              type2: null,
              id2: null,
              position_in_pictures: [],
            },
            crop: {
              unit: '%',
            },
          }))}
        />
      );
    }

    const truncated = found.map((x) => truncateObject(x));
    const filtered = truncated.filter((x) => {
      const itemMatches = (i1, i2) => {
        const keys1 = Object.keys(i1);
        for (let i = 0; i < keys1.length; i += 1) {
          const key = keys1[i];
          if (i1[key] !== i2[key]) {
            return false;
          }
        }
        return true;
      };

      if ((x._type_ === 'Address') && (x.street == null) && (x.town == null) && (x.zipcode == null) && (x.parish == null) && (x.country == null)) {
        return false;
      }

      for (let i = 0; i < ignoredItems.length; i += 1) {
        if (itemMatches(ignoredItems[i], x)) {
          return false;
        }
      }
      ignoredItems.push(makeIgnoredItem(x));

      return true;
    });
    const referFromPosition = getPrimaryPosition(referFrom[0]);
    const ShowReferFrom = showObject(referFrom[0]._type_);
    let latitude = null;
    let longitude = null;
    let tooltip = null;
    if (referFromPosition != null) {
      latitude = referFromPosition.latitude;
      longitude = referFromPosition.longitude;
      tooltip = <ShowReferFrom object={referFrom[0]} mode="oneLine" />;
    }
    filtered.sort((a, b) => {
      const sortValue = sortPriority(referFrom[0]._type_, a) - sortPriority(referFrom[0]._type_, b);
      return sortValue;
    });
    const withPosition = filtered.filter((object) => getPrimaryPosition(object) != null);
    const markers = withPosition.map((object) => {
      const position = getPrimaryPosition(object);
      const ShowObject = showObject(object._type_);
      return {
        key: `${object._type_}_${object.id}`,
        latitude: position.latitude,
        longitude: position.longitude,
        tooltip: <ShowObject object={object} mode="oneLine" />,
        popup: (
          <Button onClick={() => onDoubleClick(object)}>
            Länka
          </Button>
        ),
      };
    });
    const selectionTabs = [
      {
        key: 'List',
        label: 'Lista',
        children: (
          <div ref={mainRef}>
            <List
              bordered
              size="small"
              dataSource={filtered}
              renderItem={renderItem}
              style={{
                overflow: 'auto',
                height: mainHeight,
                width: '500px',
              }}
            />
          </div>
        ),
      },
      {
        key: 'Map',
        label: 'Karta',
        children: (
          <EmbeddedMap
            latitude={latitude}
            longitude={longitude}
            tooltip={tooltip}
            markers={markers}
          />
        ),
      },
    ];
    const referFromSingleImage = referFrom.length === 1 && referFrom[0]._type_ === 'Medium' && referFrom[0].info.content_type.startsWith('image/');
    return (
      <>
        <ShowReferFrom object={referFrom[0]} mode="oneLine" />
        <table>
          <tbody>
            <tr>
              <td>
                <Button
                  onClick={() => this.setState((prevState) => ({
                    addType: 'Person',
                    reference: {
                      ...prevState.reference,
                      name: 'Person',
                    },
                  }))}
                >
                  Ny person
                </Button>
                <Button
                  onClick={() => this.setState((prevState) => ({
                    addType: 'Event',
                    reference: {
                      ...prevState.reference,
                      name: 'Event',
                    },
                  }))}
                >
                  Ny händelse
                </Button>
                <Button
                  onClick={() => this.setState((prevState) => ({
                    addType: 'EventDate',
                    reference: {
                      ...prevState.reference,
                      name: 'Date',
                    },
                  }))}
                >
                  Nytt datum
                </Button>
                <Button
                  onClick={() => this.setState((prevState) => ({
                    addType: 'Address',
                    reference: {
                      ...prevState.reference,
                      name: 'Address',
                    },
                  }))}
                >
                  Ny adress
                </Button>
                <Button
                  onClick={() => this.setState((prevState) => ({
                    addType: 'Establishment',
                    reference: {
                      ...prevState.reference,
                      name: 'Establishment',
                    },
                  }))}
                >
                  Nytt ställe
                </Button>
                <Button
                  onClick={() => this.setState((prevState) => ({
                    addType: 'Thing',
                    reference: {
                      ...prevState.reference,
                      name: 'Thing',
                    },
                  }))}
                >
                  Ny sak
                </Button>
                <Button
                  onClick={() => this.setState((prevState) => ({
                    addType: 'Note',
                    reference: {
                      ...prevState.reference,
                      name: 'Note',
                    },
                  }))}
                >
                  Ny kommentar
                </Button>
                <Button
                  onClick={() => this.setState((prevState) => ({
                    addType: 'Relationship',
                    reference: {
                      ...prevState.reference,
                      name: 'Relationship',
                    },
                  }))}
                >
                  Nytt förhållande
                </Button>
                <Button
                  onClick={() => this.setState((prevState) => ({
                    addType: 'Medium',
                    reference: {
                      ...prevState.reference,
                      name: 'Medium',
                    },
                  }))}
                >
                  Media
                </Button>
              </td>
            </tr>
            <tr>
              <td aria-label="Search">
                <Search
                  defaultValue={searchString}
                  onChange={onChange}
                />
              </td>
            </tr>
          </tbody>
        </table>
        <table>
          <tbody>
            <tr>
              <td aria-label="Reference candidates">
                <Tabs defaultActiveKey="List" items={selectionTabs} />
              </td>
              { referFromSingleImage
                && (
                  <td aria-label="Crop image">
                    <ReactCrop
                      src={apiUrl('Medium', referFrom[0].id, 'image')}
                      crop={crop}
                      onChange={onCropChange}
                      imageStyle={{ maxHeight: mainHeight }}
                    />
                  </td>
                )}
            </tr>
            <tr ref={bottomRef}>
              <td>
                <CloseOutlined onClick={closeButtonClicked} />
                { error }
              </td>
            </tr>
          </tbody>
        </table>
      </>
    );
  }
}
AddReference.propTypes = {
  onOk: PropTypes.func.isRequired,
  referFrom: PropTypes.arrayOf(PropTypes.shape({
    _type_: PropTypes.string.isRequired,
    id: PropTypes.number.isRequired,
    related: PropTypes.shape(),
  })).isRequired,
  currentUser: PropTypes.shape({}).isRequired,
};
AddReference.defaultProps = {
};

export default AddReference;

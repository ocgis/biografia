# frozen_string_literal: true

# Fetch objects with related objects from the database
# Parameter main_ids is a list of hashes: { _type_: <type>, id: <id> }
module Related
  def related(main_ids, limit_attributes: false)
    references_level1 = matching(main_ids)
    ids_level1 = others(main_ids[0], references_level1)

    deep_ids_level1 = ids_level1.select { |object| %w[Event Relationship].include? object[:_type_] }
    references_level2 = matching(deep_ids_level1)

    all_ids = (main_ids + Reference.ids_in_references(references_level1 + references_level2)).uniq

    ids_grouped_by_type = all_ids.group_by { |local_id| local_id[:_type_] }

    objects = {}
    ids_grouped_by_type.each_key do |type|
      objects_for_type = type.constantize.with_associations.find(ids(ids_grouped_by_type[type]))
      objects_for_type_with_attributes = objects_for_type.map do |object|
        if (limit_attributes == false) && main_ids.include?({ _type_: type, id: object.id })
          object.all_attributes
        else
          object.limited_attributes
        end
      end
      objects_for_type_with_attributes.each do |object|
        objects[{ _type_: object[:_type_], id: object['id'] }] = object
      end
    end

    main_objects = main_ids.map { |main_id| objects[main_id].dup }
    assign_related(objects, main_objects, references_level1)
    main_objects.each do |main_object|
      assign_related(objects, main_object[:related][:events], references_level2)
      assign_related(objects, main_object[:related][:relationships], references_level2)
    end

    # TODO: Set version info for main object, like this:
    # @object_attributes[:version] = @object.version_info if @object.respond_to?(:version_info)

    main_objects
  end

  private

  def matching(list)
    return [] if list.empty?

    dict = list.group_by { |e| e[:_type_] }.transform_values { |e| e.map { |v| v[:id] } }
    list_by_type = dict.to_a
    query_parts = list_by_type.map do |type, ids|
      ids_str = ids.join(',')
      "((type1 = \"#{type}\" AND id1 IN (#{ids_str})) OR (type2 = \"#{type}\" AND id2 IN (#{ids_str})))"
    end
    query = query_parts.join(' OR ')
    Reference.where(query)
  end

  def others(object, references)
    references.filter_map { |reference| other(object, reference) }
  end

  def other(object, reference)
    if object[:_type_] == reference.type1 && object[:id] == reference.id1
      { _type_: reference.type2, id: reference.id2 }
    elsif object[:_type_] == reference.type2 && object[:id] == reference.id2
      { _type_: reference.type1, id: reference.id1 }
    end
  end

  def ids(id_list)
    id_list.map do |elem|
      elem[:id]
    end
  end

  def assign_related(objects, main_objects, references)
    main_objects.each do |main_object|
      main_object[:related] = {
        addresses: [],
        establishments: [],
        event_dates: [],
        events: [],
        media: [],
        notes: [],
        people: [],
        relationships: [],
        things: []
      }

      references.each do |reference|
        referenced_id = other({ id: main_object['id'], _type_: main_object[:_type_] }, reference)
        next if referenced_id.nil?

        referenced_object = objects[referenced_id].dup
        referenced_object[:reference] = reference
        main_object[:related][referenced_id[:_type_].pluralize.underscore.to_sym].append(referenced_object)
      end
    end
  end
end

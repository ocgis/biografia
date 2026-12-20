# frozen_string_literal: true

require 'related'

# Base class for the API level
module Api
  # Base class for the V1 level
  module V1
    # Base class for the V1 of the objects controller
    class ObjectsController < ActionController::Base
      layout false

      load_and_authorize_resource

      include Related

      # Log user on commit
      before_action :set_paper_trail_whodunnit
      before_action :set_current_user, only: %i[show index examine]

      # Prevent CSRF attacks by raising an exception.
      # For APIs, you may want to use :null_session instead.
      protect_from_forgery with: :exception

      rescue_from CanCan::AccessDenied do
        render status: :unauthorized, json: { error: 'Access denied' }
      end

      def get
        ids = params.require(:ids).map { |id| id.permit(:_type_, :id).to_hash.transform_keys(&:to_sym) }
        objects = related(ids, limit_attributes: ids.length > 1)
        render json: { objects: }
      end

      def add_relations
        object_params = params.require(:object).permit(
          :referName, { referTo: {} }, referFrom: %i[_type_ id], positionInPicture: %i[x y width height]
        ).to_hash.transform_keys(&:to_sym)
        refer_name = object_params[:referName]
        refer_to = object_params[:referTo].transform_keys(&:to_sym)
        refer_from = object_params[:referFrom].map { |o| o.transform_keys(&:to_sym) }
        position_in_picture = object_params[:positionInPicture]&.transform_keys(&:to_sym)

        references = if refer_to[:_type_] == 'EventDate'
                       add_relations_to_date(refer_name, refer_from, refer_to)
                     else
                       add_relations_to_old(refer_name, refer_from, refer_to, position_in_picture)
                     end

        render json: { references: }
      end

      private

      def add_relations_to_date(refer_name, refer_from, refer_to)
        existing = matching_date_references(refer_name, refer_from, refer_to)
        filtered = refer_from.reject { |o| object_referenced(refer_name, o, existing) }

        objects_dates = filtered.map do |o|
          [o, EventDate.new(date: refer_to[:date], mask: refer_to[:mask])]
        end
        objects_dates.inspect

        EventDate.transaction do
          objects_dates.each { |_, d| d.save! }
        end

        references = objects_dates.map do |o, d|
          Reference.new(name: refer_name, id1: d.id, type1: 'EventDate', id2: o[:id], type2: o[:_type_])
        end

        Reference.transaction do
          references.each(&:save!)
        end

        references
      end

      def matching_date_references(refer_name, refer_from, refer_to)
        query_parts = refer_from.map do |o|
          "(type1 = '#{o[:_type_]}' AND id1 = #{o[:id]} AND type2 = 'EventDate')" \
          ' OR ' \
          "(type2 = '#{o[:_type_]}' AND id2 = #{o[:id]} AND type1 = 'EventDate')"
        end

        query = "(name = '#{refer_name}')" \
                ' AND ' \
                '(' \
                "#{query_parts.join(' OR ')}" \
                ')'

        references = Reference.where(query)

        event_date_ids = references.map { |r| r.type1 == 'EventDate' ? r.id1 : r.id2 }

        event_dates = EventDate.where(id: event_date_ids).where(date: refer_to[:date], mask: refer_to[:mask])

        references.select { |r| reference_matched(r, event_dates) }
      end

      def reference_matched(reference, objects)
        objects.any? do |object|
          ((object.id == reference.id1 && object.instance_of?(reference.type1.constantize)) ||
           (object.id == reference.id2 && object.instance_of?(reference.type2.constantize)))
        end
      end

      def add_relations_to_old(refer_name, refer_from, refer_to, position_in_picture)
        existing = matching_references(refer_name, refer_from, refer_to)
        filtered = refer_from.reject { |o| object_referenced(refer_name, o, existing) }

        references = filtered.map do |o|
          reference =
            Reference.new(name: refer_name, id1: refer_to[:id], type1: refer_to[:_type_], id2: o[:id], type2: o[:_type_])
          reference.position_in_pictures.build(position_in_picture) unless position_in_picture.nil?
          reference
        end

        Reference.transaction do
          references.each(&:save!)
        end

        references
      end

      def matching_references(refer_name, refer_from, refer_to)
        query_parts = refer_from.map do |o|
          "(type1 = '#{o[:_type_]}' AND id1 = #{o[:id]} AND type2 = '#{refer_to[:_type_]}' AND id2 = #{refer_to[:id]})" \
          ' OR ' \
          "(type2 = '#{o[:_type_]}' AND id2 = #{o[:id]} AND type1 = '#{refer_to[:_type_]}' AND id1 = #{refer_to[:id]})"
        end

        query = "(name = '#{refer_name}')" \
                ' AND ' \
                '(' \
                "#{query_parts.join(' OR ')}" \
                ')'

        Reference.where(query)
      end

      def object_referenced(name, object, references)
        references.any? do |r|
          name == r.name &&
            ((object[:id] == r.id1 && object[:_type_] == r.type1) ||
             (object[:id] == r.id2 && object[:_type_] == r.type2))
        end
      end
    end
  end
end
